# Django Chat

Chat with user registration and login.

Features:
- Registration and login (Django auth)
- Public and private chat room
- Messages stored in SQLite (Django ORM)
- Client uses short polling (AJAX)

How to run (Windows):

1. Create and activate a virtual environment:
   python -m venv .venv
   .venv\Scripts\activate

2. Install dependencies:
   pip install -r requirements.txt

3. Run migrations:
   python manage.py migrate

4. (Optional) Create a superuser:
   python manage.py createsuperuser

5. Start development server:
   python manage.py runserver

Open http://127.0.0.1:8000/ to register or sign in.

Notes:
- This is a minimal implementation for learning; for production add HTTPS, stronger validation, and use WebSockets (Django Channels) for real-time.
- Replace `SECRET_KEY` in `chatproject/settings.py` before deploying.
