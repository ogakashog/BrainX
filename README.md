# BrainX - AI Assistant

BrainX is a modern, dark-themed AI chat interface powered by the Groq API. It features a sleek, responsive design with real-time markdown rendering and persistent chat history.

![BrainX Logo](Logo.png)

## ✨ Features

- **Groq API Integration**: High-performance AI responses using models like Llama 3.
- **Modern UI/UX**: Dark-themed, premium interface with smooth animations and responsive layout.
- **Markdown Support**: Renders code blocks, tables, and formatted text using `marked.js` and `DOMPurify`.
- **Local History**: Your conversations are saved locally in your browser for privacy.
- **Theme Support**: Easily toggle between dark and light modes.
- **Zero Dependencies**: Pure HTML, CSS, and Vanilla JavaScript (CDN-based libraries for markdown).

## 🚀 Getting Started

1. **Clone the repository**:
   ```bash
   git clone https://github.com/[YOUR_USERNAME]/BrainX.git
   ```

2. **Open `index.html`**:
   Simply open the `index.html` file in any modern web browser.

3. **Configure API Key**:
   - Open `script.js` and add your Groq API key to the `GROQ_API_KEY` constant.
   - *Alternatively*, use the in-app settings (if applicable) to enter your key.

## 🛠️ Tech Stack

- **Frontend**: HTML5, CSS3 (Vanilla), JavaScript (ES6+)
- **Libraries**: 
  - [Marked.js](https://marked.js.org/) for Markdown parsing.
  - [DOMPurify](https://github.com/cure53/dompurify) for sanitizing HTML.
  - [Inter Font](https://fonts.google.com/specimen/Inter) for typography.

## 📄 License

This project is open-source and available under the [MIT License](LICENSE).
