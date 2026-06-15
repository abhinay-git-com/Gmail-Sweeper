<div align="center">

# 🧹 Gmail Sweeper

### Scan, Categorize, and Bulk-Delete Unwanted Emails Securely

![Gmail Sweeper Banner](public/banner.png)

[![GitHub license](https://img.shields.io/github/license/abhinay-git-com/Gmail-Sweeper?style=for-the-badge&color=8b5cf6)](https://github.com/abhinay-git-com/Gmail-Sweeper/blob/main/LICENSE)
[![NodeJS](https://img.shields.io/badge/node.js-v16%2B-339933?style=for-the-badge&logo=node.js&logoColor=white)](https://nodejs.org/)
[![Privacy](https://img.shields.io/badge/Privacy-100%25_Local-0ea5e9?style=for-the-badge&logo=lock&logoColor=white)](#-privacy-first-architecture)
[![Status](https://img.shields.io/badge/Build-Passing-10b981?style=for-the-badge)](https://github.com/abhinay-git-com/Gmail-Sweeper)

<p align="center">
  A modern, high-performance, and privacy-first local web application designed to help you clean up clutter in your Gmail inbox instantly.
  <br />
  <a href="#-features"><strong>Explore features »</strong></a>
  ·
  <a href="#-getting-started"><strong>Setup instructions »</strong></a>
  ·
  <a href="https://github.com/abhinay-git-com/Gmail-Sweeper/issues"><strong>Report Bug »</strong></a>
</p>

</div>

---

## 🔒 Privacy-First Architecture

Unlike traditional email decluttering tools that require you to link your Google account to a third-party server, **Gmail Sweeper runs entirely on your local machine**.
* **Zero Remote Logging**: Your email address and credentials never leave your local environment.
* **Direct Connections**: The local Node.js server connects directly to Google's official IMAP servers (`imap.gmail.com`).
* **Session Storage Only**: Credentials are kept in transient session memory and are wiped immediately when you log out or close the browser tab.

---

## ✨ Key Features

- **⚡ OTP & Verification Scanner (New)**: Detects and groups one-time passwords, login codes, and system security alerts to sweep them away after use.
- **🏷️ Automated Categorization**: Automatically groups emails into structured categories:
  - **Newsletters**: Subscription lists and newsletters.
  - **Social Media**: Updates from LinkedIn, X/Twitter, Facebook, etc.
  - **Promotions**: Marketing emails, sales, and coupons.
  - **Large Emails**: Messages larger than 5 MB to help you reclaim Google Drive storage.
  - **Old Emails**: Mail older than 1 year.
- **🔍 Quick Subject & Sender Actions**:
  - Hover over any email row to instantly select all emails with that exact subject or from that specific sender.
  - One-click filter by subject to isolate conversations.
- **🗳️ Gmail-style Bulk Selection**: Select thousands of matching emails across pages simultaneously with the **"Select all matching"** banner.
- **🚫 Domain & Sender Blocklist**: Pre-selects unwanted senders or entire domains (e.g. `spammer.com`) automatically during each scan.
- **🎯 Quick Sweep Bar**: Type any email address or domain and instantly select and sweep all matches to your Trash folder.

---

## 🛠️ Tech Stack

* **Backend**: Node.js & Express
* **IMAP Protocol**: ImapFlow (a modern, secure, promise-based IMAP client)
* **Frontend**: Responsive HTML5, Vanilla CSS3 (Modern dark-mode glassmorphic theme), and Vanilla JavaScript
* **Icons**: Lucide Icons

---

## 🚀 Getting Started

### Prerequisites

Make sure you have [Node.js](https://nodejs.org/) installed (v16.0.0 or higher).

### Installation & Run

1. Clone the repository:
   ```bash
   git clone https://github.com/abhinay-git-com/Gmail-Sweeper.git
   cd Gmail-Sweeper
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Launch the application:
   ```bash
   npm start
   ```

4. Open [http://localhost:3000](http://localhost:3000) in your web browser.

---

## ⚙️ Gmail Connection Configuration

Google requires a quick configuration before allowing local script connections.

### 1. Enable IMAP in Gmail Settings
1. Open Gmail in your browser.
2. Click the **Gear Icon (Settings)** in the top right > **See all settings**.
3. Navigate to the **Forwarding and POP/IMAP** tab.
4. Set **IMAP Access** to **Enable IMAP**.
5. Click **Save Changes** at the bottom.

### 2. Generate a Google App Password
1. Go to your [Google Account Dashboard](https://myaccount.google.com/).
2. Navigate to the **Security** tab.
3. Under *How you sign in to Google*, verify that **2-Step Verification** is turned **ON** (this is required).
4. Click on **2-Step Verification**, scroll to the very bottom, and select **App Passwords**.
5. Give the password a name (e.g., `Gmail Sweeper`) and click **Create**.
6. Copy the generated **16-character code** (e.g., `xxxx xxxx xxxx xxxx`). Use this code as your password in the Gmail Sweeper login panel.

---

## 📄 License

Distributed under the MIT License. See [LICENSE](LICENSE) for details.
