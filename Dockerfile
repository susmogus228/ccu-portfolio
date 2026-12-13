FROM python:3.13-slim-bookworm
ENV PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1 PIP_DISABLE_PIP_VERSION_CHECK=1
WORKDIR /app
COPY backend/requirements.txt .
RUN python -m pip install --no-cache-dir --only-binary=:all: -r requirements.txt && python -m pip check
COPY frontend /app/frontend
COPY backend /app
USER 10001:10001
CMD ["gunicorn", "--no-control-socket", "--workers=2", "--threads=3", "--bind=0.0.0.0:8000", "--timeout=100", "--worker-tmp-dir=/tmp", "ccu.wsgi:application"]
