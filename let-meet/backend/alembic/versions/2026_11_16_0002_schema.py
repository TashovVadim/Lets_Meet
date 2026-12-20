"""Full schema: users, meetings, participants, places, times, votes, invitations

Revision ID: 0002_schema
Revises: 0001_skeleton
Create Date: 2026-11-16
"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = "0002_schema"
down_revision: Union[str, None] = "0001_skeleton"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def meeting_status() -> sa.Enum:
    return sa.Enum(
        "voting", "scheduled", "past", "cancelled",
        name="meetingstatus", native_enum=False, create_constraint=False,
        length=20,
    )


def invite_status() -> sa.Enum:
    return sa.Enum(
        "pending", "accepted", "declined",
        name="invitestatus", native_enum=False, create_constraint=False,
        length=20,
    )


def participant_role() -> sa.Enum:
    return sa.Enum(
        "organizer", "member",
        name="participantrole", native_enum=False, create_constraint=False,
        length=20,
    )


def upgrade() -> None:
    ms_enum = meeting_status()
    is_enum = invite_status()
    pr_enum = participant_role()

    op.create_table(
        "users",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("contact", sa.String(length=120), nullable=False),
        sa.Column("name", sa.String(length=80), nullable=False),
        sa.Column("avatar_color", sa.String(length=20), nullable=False),
        sa.Column("avatar_url", sa.String(length=500), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("CURRENT_TIMESTAMP"),
            nullable=False,
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_users")),
        # Uniqueness of contact is enforced by the unique index ix_users_contact
    )
    op.create_index(
        op.f("ix_users_contact"), "users", ["contact"], unique=True
    )

    op.create_table(
        "meetings",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("title", sa.String(length=120), nullable=False),
        sa.Column("description", sa.Text(), nullable=True),
        sa.Column("status", ms_enum, nullable=False),
        sa.Column("organizer_id", sa.Integer(), nullable=False),
        sa.Column("selected_place_id", sa.Integer(), nullable=True),
        sa.Column("selected_time_id", sa.Integer(), nullable=True),
        sa.Column("allow_suggestions", sa.Boolean(), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("CURRENT_TIMESTAMP"),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("CURRENT_TIMESTAMP"),
            nullable=False,
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_meetings")),
        sa.ForeignKeyConstraint(
            ["organizer_id"],
            ["users.id"],
            name=op.f("fk_meetings_organizer_id_users"),
            ondelete="CASCADE",
        ),
        # NOTE: selected_place_id / selected_time_id FKs are created at the
        # end of upgrade() via use_alter, since the target tables do not
        # exist yet at this point.
    )
    op.create_index(op.f("ix_meetings_status"), "meetings", ["status"], unique=False)
    op.create_index(
        op.f("ix_meetings_organizer_id"), "meetings", ["organizer_id"], unique=False
    )

    op.create_table(
        "meeting_participants",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("meeting_id", sa.Integer(), nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column("role", pr_enum, nullable=False),
        sa.Column("invite_status", is_enum, nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("CURRENT_TIMESTAMP"),
            nullable=False,
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_meeting_participants")),
        sa.UniqueConstraint(
            "meeting_id", "user_id", name="uq_participant_meeting_user"
        ),
        sa.ForeignKeyConstraint(
            ["meeting_id"],
            ["meetings.id"],
            name=op.f("fk_meeting_participants_meeting_id_meetings"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["user_id"],
            ["users.id"],
            name=op.f("fk_meeting_participants_user_id_users"),
            ondelete="CASCADE",
        ),
    )
    op.create_index(
        op.f("ix_meeting_participants_meeting_id"),
        "meeting_participants",
        ["meeting_id"],
        unique=False,
    )
    op.create_index(
        op.f("ix_meeting_participants_user_id"),
        "meeting_participants",
        ["user_id"],
        unique=False,
    )

    op.create_table(
        "place_options",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("meeting_id", sa.Integer(), nullable=False),
        sa.Column("name", sa.String(length=120), nullable=False),
        sa.Column("category", sa.String(length=60), nullable=True),
        sa.Column("photo_url", sa.String(length=500), nullable=True),
        sa.Column("address", sa.String(length=255), nullable=True),
        sa.Column("latitude", sa.Float(), nullable=True),
        sa.Column("longitude", sa.Float(), nullable=True),
        sa.Column("proposed_by", sa.Integer(), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("CURRENT_TIMESTAMP"),
            nullable=False,
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_place_options")),
        sa.ForeignKeyConstraint(
            ["meeting_id"],
            ["meetings.id"],
            name=op.f("fk_place_options_meeting_id_meetings"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["proposed_by"],
            ["users.id"],
            name=op.f("fk_place_options_proposed_by_users"),
            ondelete="SET NULL",
        ),
    )
    op.create_index(
        op.f("ix_place_options_meeting_id"), "place_options", ["meeting_id"], unique=False
    )

    op.create_table(
        "place_votes",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("place_option_id", sa.Integer(), nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("CURRENT_TIMESTAMP"),
            nullable=False,
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_place_votes")),
        sa.UniqueConstraint(
            "place_option_id", "user_id", name="uq_place_vote_user"
        ),
        sa.ForeignKeyConstraint(
            ["place_option_id"],
            ["place_options.id"],
            name=op.f("fk_place_votes_place_option_id_place_options"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["user_id"],
            ["users.id"],
            name=op.f("fk_place_votes_user_id_users"),
            ondelete="CASCADE",
        ),
    )
    op.create_index(
        op.f("ix_place_votes_place_option_id"),
        "place_votes",
        ["place_option_id"],
        unique=False,
    )
    op.create_index(op.f("ix_place_votes_user_id"), "place_votes", ["user_id"], unique=False)

    op.create_table(
        "time_options",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("meeting_id", sa.Integer(), nullable=False),
        sa.Column("start_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("proposed_by", sa.Integer(), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("CURRENT_TIMESTAMP"),
            nullable=False,
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_time_options")),
        sa.ForeignKeyConstraint(
            ["meeting_id"],
            ["meetings.id"],
            name=op.f("fk_time_options_meeting_id_meetings"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["proposed_by"],
            ["users.id"],
            name=op.f("fk_time_options_proposed_by_users"),
            ondelete="SET NULL",
        ),
    )
    op.create_index(op.f("ix_time_options_start_at"), "time_options", ["start_at"], unique=False)
    op.create_index(
        op.f("ix_time_options_meeting_id"), "time_options", ["meeting_id"], unique=False
    )

    op.create_table(
        "time_votes",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("time_option_id", sa.Integer(), nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("CURRENT_TIMESTAMP"),
            nullable=False,
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_time_votes")),
        sa.UniqueConstraint("time_option_id", "user_id", name="uq_time_vote_user"),
        sa.ForeignKeyConstraint(
            ["time_option_id"],
            ["time_options.id"],
            name=op.f("fk_time_votes_time_option_id_time_options"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["user_id"],
            ["users.id"],
            name=op.f("fk_time_votes_user_id_users"),
            ondelete="CASCADE",
        ),
    )
    op.create_index(
        op.f("ix_time_votes_time_option_id"),
        "time_votes",
        ["time_option_id"],
        unique=False,
    )
    op.create_index(op.f("ix_time_votes_user_id"), "time_votes", ["user_id"], unique=False)

    op.create_table(
        "invitations",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("meeting_id", sa.Integer(), nullable=False),
        sa.Column("to_user_id", sa.Integer(), nullable=False),
        sa.Column("status", is_enum, nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("CURRENT_TIMESTAMP"),
            nullable=False,
        ),
        sa.Column("responded_at", sa.DateTime(timezone=True), nullable=True),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_invitations")),
        sa.UniqueConstraint("meeting_id", "to_user_id", name="uq_invitation_meeting_user"),
        sa.ForeignKeyConstraint(
            ["meeting_id"],
            ["meetings.id"],
            name=op.f("fk_invitations_meeting_id_meetings"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["to_user_id"],
            ["users.id"],
            name=op.f("fk_invitations_to_user_id_users"),
            ondelete="CASCADE",
        ),
    )
    op.create_index(
        op.f("ix_invitations_meeting_id"), "invitations", ["meeting_id"], unique=False
    )
    op.create_index(
        op.f("ix_invitations_to_user_id"), "invitations", ["to_user_id"], unique=False
    )

    # Deferred FKs from meetings to option tables (use_alter) can now be
    # created since both tables exist.
    with op.batch_alter_table("meetings") as batch:
        batch.create_foreign_key(
            op.f("fk_meetings_selected_place_id_place_options"),
            "place_options",
            ["selected_place_id"],
            ["id"],
            ondelete="SET NULL",
        )
        batch.create_foreign_key(
            op.f("fk_meetings_selected_time_id_time_options"),
            "time_options",
            ["selected_time_id"],
            ["id"],
            ondelete="SET NULL",
        )


def downgrade() -> None:
    op.drop_table("invitations")
    op.drop_table("time_votes")
    op.drop_table("time_options")
    op.drop_table("place_votes")
    op.drop_table("place_options")
    op.drop_table("meeting_participants")
    op.drop_index(op.f("ix_meetings_status"), table_name="meetings")
    op.drop_index(op.f("ix_meetings_organizer_id"), table_name="meetings")
    op.drop_table("meetings")
    op.drop_index(op.f("ix_users_contact"), table_name="users")
    op.drop_table("users")
