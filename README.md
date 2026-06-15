# 🧹 Gmail Sweeper

Gmail Sweeper is a modern, privacy-focused, local web application designed to help you scan, categorize, and bulk-delete unwanted emails from your Gmail inbox securely. 

It runs entirely on your local machine, connecting directly to Gmail's IMAP servers, which means your email credentials and data never leave your computer.

---

## ✨ Features

- **Categorized Scanning**: Automatically categorizes your emails into 5 primary groups:
  - **Newsletters**: Mailing lists and subscriptions.
  - **Social Media**: Notifications from LinkedIn, X (Twitter), Facebook, etc.
  - **Promotions**: Deals, sales, and marketing emails.
  - **Large Emails**: Messages larger than 5 MB (helps you free up Google Drive storage).
  - **Old Emails**: Emails older than 1 year.
- **Smart Filtering**: Quickly search and filter through the scanned list in real-time.
- **Bulk Delete / Sweep**: Select specific categories or individual emails and sweep them to Gmail's Trash folder with a single click.
- **Custom Blocklist**: Block specific senders or entire domains. Emails from these senders are automatically pre-selected for trashing on future scans.
- **100% Private**: Your credentials are only stored in your browser session and sent to your local Node.js server. No third-party tracking or cloud database storage.

---

## 🛠️ Tech Stack

- **Backend**: Node.js, Express, [ImapFlow](https://github.com/postalsys/imapflow) (modern, secure IMAP client).
- **Frontend**: Vanilla HTML5, CSS3 (Modern Glassmorphic UI, custom themes, dark mode), and Vanilla JavaScript.
- **Icons**: Lucide Icons.

---

## 🚀 Getting Started

### Prerequisites

Make sure you have [Node.js](https://nodejs.org/) (v16.0.0 or higher) installed on your computer.

### Installation

1. Clone or download this project folder.
2. Open your terminal in the project directory.
3. Install the dependencies:
   ```bash
   npm install
   ```

### Running the Application

1. Start the local server:
   ```bash
   npm start
   ```
2. Open your browser and navigate to:
   [http://localhost:3000](http://localhost:3000)

---

## 🔒 Gmail Security & Connection Setup

Because Google has deprecated "Less Secure Apps" (direct login with standard passwords), you must configure Gmail to allow IMAP access and use an App Password.

### Step 1: Enable IMAP in Gmail Settings
1. Log in to your Gmail account on a web browser.
2. Click the **Settings (gear icon)** in the top right, then select **See all settings**.
3. Go to the **Forwarding and POP/IMAP** tab.
4. In the **IMAP access** section, select **Enable IMAP**.
5. Scroll to the bottom and click **Save Changes**.

### Step 2: Generate a Google App Password
1. Go to your [Google Account Dashboard](https://myaccount.google.com/).
2. On the left navigation panel, click **Security**.
3. Under *How you sign in to Google*, make sure **2-Step Verification** is turned **ON** (App Passwords require 2FA).
4. Click on **2-Step Verification**, scroll to the bottom of the page, and select **App Passwords**.
5. Enter a name for the app (e.g., `Gmail Sweeper`) and click **Create**.
6. Google will generate a **16-character password** (e.g., `xxxx xxxx xxxx xxxx`).
7. Copy this password and use it in the password field of the Gmail Sweeper web interface.

---

## 📄 License

This project is open-source and available under the [MIT License](LICENSE).
