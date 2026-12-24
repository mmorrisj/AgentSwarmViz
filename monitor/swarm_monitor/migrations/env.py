"""Run by alembic. `swarm_monitor.db.migrate` hands over the connection to use."""

from alembic import context

from swarm_monitor.db import Base, make_engine


def run(connection) -> None:
    context.configure(connection=connection, target_metadata=Base.metadata)
    with context.begin_transaction():
        context.run_migrations()


given = context.config.attributes.get("connection")
if given is not None:
    run(given)
else:
    with make_engine().begin() as connection:
        run(connection)
