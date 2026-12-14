FROM python:3.12-slim
WORKDIR /app
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
COPY backend/requirements.txt backend/
RUN pip install --no-cache-dir -r backend/requirements.txt
COPY backend/__init__.py backend/app.py backend/archive.py backend/
COPY backend/templates/ backend/templates/
COPY backend/data/ backend/data/
USER 10001
CMD ["gunicorn", "--bind=0.0.0.0:8000", "--workers=1", "--threads=4", "backend.app:create_app()"]
