"""Base des tables SQLAlchemy, mappées sur schema.sql (AR-06). Jamais de create_all."""
from sqlalchemy.orm import DeclarativeBase


class Base(DeclarativeBase):
    pass
