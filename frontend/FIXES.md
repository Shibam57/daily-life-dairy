# Frontend changes

- Removed the email verification page and route.
- Removed verification notices from login and signup and the resend button label.
- Signup requires a profile image and redirects to login after the backend confirms account creation.
- Removed the obsolete verification endpoint from the API client's public paths.
- Retained cookie-based authentication, session confirmation before redirect, refresh coordination and existing React design.
