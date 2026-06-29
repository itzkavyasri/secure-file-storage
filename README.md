# SecureStorage - Advanced Node.js File Management System

SecureStorage is a fully functional web application designed for secure file storage and management. It features enterprise-grade security with Two-Factor Authentication (2FA), password hashing, and session management.

## 🚀 Features

- **Robust Security**: 
    - Password hashing using `bcryptjs`.
    - Two-Factor Authentication (2FA) via Google Authenticator (OTP).
    - Session-based authentication.
- **File Management**:
    - Secure file uploads with unique naming to prevent collisions.
    - Protected file downloads (only owners can download their files).
    - File deletion with automatic cleanup from disk.
- **Modern UI**:
    - Sleek landing page.
    - Responsive dashboard using Bootstrap 5.
    - User profile and contact pages.
- **Database**: 
    - Lightweight and portable SQLite3 database.

## 🛠️ Installation & Setup

Follow these steps to run SecureStorage on your laptop:

### 1. Prerequisites
- [Node.js](https://nodejs.org/) (v14 or higher recommended)
- [npm](https://www.npmjs.com/) (installed with Node.js)

### 2. Clone or Extract the Project
Make sure all files are in a dedicated folder.

### 3. Install Dependencies
Open your terminal/command prompt in the project directory and run:
```bash
npm install
```

### 4. Configure Environment Variables
Create a file named `.env` in the root directory (one is already provided for you) with the following content:
```env
PORT=3000
SESSION_SECRET=your_secret_key_here
DATABASE_PATH=db.sqlite
NODE_ENV=development
```

### 5. Start the Application
You can start the server in two ways:

- **Production Mode**:
  ```bash
  npm start
  ```
- **Development Mode** (requires `nodemon`):
  ```bash
  npm run dev
  ```

### 6. Access the App
Open your browser and navigate to:
`http://localhost:3000`

## 📱 How to Use 2FA

1. **Sign Up**: Create a new account with your email and password.
2. **Scan QR Code**: You will see a QR code. Use an app like **Google Authenticator** or **Authy** on your phone to scan it.
3. **Verify**: Enter the 6-digit code from the app to complete your registration.
4. **Login**: For every subsequent login, you will need to provide your email, password, and the latest 2FA code.

## 📁 Project Structure

- `index.js`: Main backend logic and server setup.
- `views/`: EJS templates for the frontend.
- `uploads/`: Directory where uploaded files are securely stored.
- `db.sqlite`: The database file (generated automatically).
- `.env`: Configuration settings.

## 🛡️ Security Notes
- Passwords are never stored in plain text.
- Files are renamed during upload to prevent unauthorized access via predictable URLs.
- Access control middleware ensures users can only see and delete their own files.

---
Built with ❤️ by Antigravity AI
