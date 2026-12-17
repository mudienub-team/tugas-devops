# Image: tugas-devops-db
# MySQL database with the initial schema baked in.

FROM mysql:8.0

LABEL org.opencontainers.image.title="tugas-devops-db"

# Scripts in this directory run once, when the data volume is first created
COPY init.sql /docker-entrypoint-initdb.d/init.sql
