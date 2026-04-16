"""
Billing: SQLite-backed trial tracking + Stripe subscription management.
"""
import os
import stripe
from datetime import datetime
from sqlalchemy import create_engine, Column, String, Integer, Boolean, DateTime
from sqlalchemy.orm import DeclarativeBase, Session

# NOTE: stripe.api_key is set in BillingManager.__init__ (after load_dotenv() runs)
MAX_FREE_TRIALS = int(os.environ.get("MAX_FREE_TRIALS", 3))
DATABASE_URL = os.environ.get("DATABASE_URL", "sqlite:///./codereview.db")

engine = create_engine(DATABASE_URL, connect_args={"check_same_thread": False})


class Base(DeclarativeBase):
    pass


class UserDB(Base):
    __tablename__ = "users"

    user_id = Column(String, primary_key=True)
    email = Column(String, nullable=True)
    trials_used = Column(Integer, default=0)
    is_subscribed = Column(Boolean, default=False)
    stripe_customer_id = Column(String, nullable=True)
    stripe_subscription_id = Column(String, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)


Base.metadata.create_all(engine)


class BillingManager:
    def __init__(self):
        # Set Stripe key here so load_dotenv() in main.py runs first
        stripe.api_key = os.environ.get("STRIPE_SECRET_KEY", "")

    def get_or_create_user(self, user_id: str, email: str | None = None) -> UserDB:
        with Session(engine) as session:
            user = session.get(UserDB, user_id)
            if not user:
                user = UserDB(user_id=user_id, email=email)
                session.add(user)
                session.commit()
            # Always refresh inside the session to avoid DetachedInstanceError
            session.refresh(user)
            # expunge lets us access attributes after session closes
            session.expunge(user)
            return user

    def can_use_service(self, user_id: str) -> tuple[bool, str]:
        """
        Returns (allowed: bool, reason: str).
        Allowed if subscribed OR has remaining free trials.
        """
        with Session(engine) as session:
            user = session.get(UserDB, user_id)
            if not user:
                return True, "new_user"
            if user.is_subscribed:
                return True, "subscribed"
            remaining = MAX_FREE_TRIALS - user.trials_used
            if remaining > 0:
                return True, f"trial_{remaining}_remaining"
            return False, "trial_exhausted"

    def consume_trial(self, user_id: str, email: str | None = None) -> int:
        """Increment trial counter. Returns trials_used after increment."""
        with Session(engine) as session:
            user = session.get(UserDB, user_id)
            if not user:
                user = UserDB(user_id=user_id, email=email, trials_used=1)
                session.add(user)
            elif not user.is_subscribed:
                user.trials_used += 1
            session.commit()
            return user.trials_used

    def handle_stripe_webhook(self, payload: bytes, sig_header: str) -> dict:
        """Process Stripe webhook events."""
        webhook_secret = os.environ.get("STRIPE_WEBHOOK_SECRET", "")
        try:
            event = stripe.Webhook.construct_event(payload, sig_header, webhook_secret)
        except stripe.errors.SignatureVerificationError:
            return {"error": "invalid_signature"}

        event_type = event["type"]

        if event_type == "customer.subscription.created":
            sub = event["data"]["object"]
            self._activate_subscription(sub["customer"], sub["id"])
        elif event_type == "customer.subscription.deleted":
            sub = event["data"]["object"]
            self._deactivate_subscription(sub["customer"])
        elif event_type == "invoice.payment_failed":
            sub_id = event["data"]["object"].get("subscription")
            if sub_id:
                self._handle_payment_failed(sub_id)

        return {"status": "handled", "event": event_type}

    def create_checkout_session(self, user_id: str, email: str) -> str:
        """Create a Stripe Checkout URL for subscribing. Returns the checkout URL."""
        price_id = os.environ.get("STRIPE_PRICE_ID", "")
        customer = stripe.Customer.create(email=email, metadata={"user_id": user_id})

        with Session(engine) as session:
            user = session.get(UserDB, user_id)
            if not user:
                user = UserDB(user_id=user_id, email=email, stripe_customer_id=customer["id"])
                session.add(user)
            else:
                user.stripe_customer_id = customer["id"]
            session.commit()

        app_url = os.environ.get("APP_URL", "http://localhost:8000").rstrip("/")
        checkout = stripe.checkout.Session.create(
            customer=customer["id"],
            payment_method_types=["card"],
            line_items=[{"price": price_id, "quantity": 1}],
            mode="subscription",
            success_url=f"{app_url}/success?session_id={{CHECKOUT_SESSION_ID}}",
            cancel_url=f"{app_url}/cancel",
        )
        return checkout["url"]

    def _activate_subscription(self, stripe_customer_id: str, subscription_id: str):
        with Session(engine) as session:
            from sqlalchemy import select
            stmt = select(UserDB).where(UserDB.stripe_customer_id == stripe_customer_id)
            user = session.scalars(stmt).first()
            if user:
                user.is_subscribed = True
                user.stripe_subscription_id = subscription_id
                session.commit()

    def _deactivate_subscription(self, stripe_customer_id: str):
        with Session(engine) as session:
            from sqlalchemy import select
            stmt = select(UserDB).where(UserDB.stripe_customer_id == stripe_customer_id)
            user = session.scalars(stmt).first()
            if user:
                user.is_subscribed = False
                session.commit()

    def _handle_payment_failed(self, subscription_id: str):
        with Session(engine) as session:
            from sqlalchemy import select
            stmt = select(UserDB).where(UserDB.stripe_subscription_id == subscription_id)
            user = session.scalars(stmt).first()
            if user:
                user.is_subscribed = False
                session.commit()
