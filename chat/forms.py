from django import forms
from django.contrib.auth.forms import UserCreationForm
from django.contrib.auth import get_user_model
from django.contrib.auth.validators import UnicodeUsernameValidator


class CustomUserCreationForm(UserCreationForm):
    username = forms.CharField(
        label='Username',
        max_length=150,
        min_length=6,
        validators=[UnicodeUsernameValidator()],
        help_text='',
    )

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        # hide the automatic password-validator descriptions on the registration page
        # (they're still enforced by Django's validators; this only removes the help text)
        self.fields['password1'].help_text = ''
        # remove the "Enter the same password as before..." hint
        self.fields['password2'].help_text = ''

    class Meta(UserCreationForm.Meta):
        model = get_user_model()
        fields = UserCreationForm.Meta.fields
