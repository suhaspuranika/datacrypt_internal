FROM python:3.11-slim

# Non-root user
RUN groupadd -r portal && useradd -r -g portal portal

WORKDIR /app

# Install dependencies first (layer cache)
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Copy application code
COPY app/ ./app/
COPY alembic.ini .
COPY generate_keys.py .

# Keys directory (mount as volume in prod, or copy in CI)
RUN mkdir -p keys && chown -R portal:portal /app

USER portal

EXPOSE 8000

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
