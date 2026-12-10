FROM python:3.12-slim-bookworm
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
WORKDIR /app
COPY task-management-django/requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt 'PyMySQL[rsa]>=1.1,<2.0'
COPY task-management-django/ ./
COPY docker/run-worker.py /app/run-worker.py
USER 1000:1000
CMD ["python", "run-worker.py"]
