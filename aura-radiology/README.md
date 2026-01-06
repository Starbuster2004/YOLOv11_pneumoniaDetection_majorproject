# RadiantAI - Pneumonia Detection Frontend

A modern, AI-powered frontend for pneumonia detection using chest X-ray analysis. Built with Next.js, TypeScript, and Tailwind CSS.

## Features

- 🏥 **Medical Image Analysis**: Upload and analyze chest X-ray images
- 🤖 **AI-Powered Detection**: Real-time pneumonia detection using YOLOv11
- 📝 **Detailed Medical Reports**: AI-generated comprehensive medical reports
- 📹 **Live Camera Analysis**: Real-time analysis via WebSocket connection
- 👤 **Patient Information**: Optional patient data collection for enhanced analysis
- ⚙️ **Configurable LLM**: Support for multiple AI providers (OpenAI, Anthropic, Ollama, Gemini)
- 📊 **System Statistics**: Real-time monitoring and performance metrics
- 🎨 **Modern UI**: Beautiful, responsive interface with smooth animations

## Prerequisites

- Node.js 18+ 
- npm or pnpm
- Backend API running on `http://localhost:8000`

## Installation

1. **Install dependencies:**
   ```bash
   cd aura-radiology
   npm install
   # or
   pnpm install
   ```

2. **Configure environment:**
   Create a `.env.local` file in the root directory:
   ```env
   NEXT_PUBLIC_API_URL=http://localhost:8000
   ```

3. **Start the development server:**
   ```bash
   npm run dev
   # or
   pnpm dev
   ```

4. **Open your browser:**
   Navigate to `http://localhost:3000`

## Backend Connection

This frontend connects to the FastAPI backend with the following endpoints:

- `POST /analyze/upload` - Upload and analyze images
- `POST /analyze/detailed/{analysis_id}` - Generate detailed reports
- `POST /analyze/camera` - Analyze camera frames
- `WebSocket /ws/camera` - Real-time camera analysis
- `PUT /configure/llm` - Update LLM configuration
- `GET /stats` - System statistics
- `GET /` - Health check

## Project Structure

```
aura-radiology/
├── app/                    # Next.js app directory
├── components/             # React components
│   ├── dashboard/         # Dashboard components
│   ├── ui/               # Reusable UI components
│   ├── camera-analysis.tsx
│   ├── settings-page.tsx
│   ├── stats-page.tsx
│   └── patient-form.tsx
├── lib/                   # Utilities and configuration
│   ├── api.ts            # API service layer
│   ├── config.ts         # App configuration
│   └── utils.ts          # Utility functions
└── public/               # Static assets
```

## Key Components

### API Service (`lib/api.ts`)
- Centralized API communication
- Type-safe interfaces
- Error handling
- WebSocket management

### Dashboard (`components/dashboard.tsx`)
- Main application interface
- Image upload and analysis
- Results display
- Navigation management

### Camera Analysis (`components/camera-analysis.tsx`)
- Real-time camera feed
- WebSocket connection
- Live analysis results
- Medical report generation

### Settings Page (`components/settings-page.tsx`)
- LLM configuration
- Provider selection
- API key management
- Advanced settings

### Statistics Page (`components/stats-page.tsx`)
- System monitoring
- Performance metrics
- Model information
- Health status

## Usage

### Image Analysis
1. Navigate to the main dashboard
2. Upload a chest X-ray image (PNG, JPEG, etc.)
3. Fill in optional patient information
4. Choose analysis mode (Basic or Detailed)
5. Click "Generate Analysis" to start processing
6. View results in the right panel

### Live Camera Analysis
1. Click "Live Camera" in the sidebar
2. Grant camera permissions
3. Click "Start Camera" to begin streaming
4. View real-time analysis results
5. Generate detailed reports as needed

### Settings Configuration
1. Click "Settings" in the sidebar
2. Select your preferred LLM provider
3. Enter API credentials
4. Configure advanced settings
5. Test the connection
6. Save changes

## API Integration

The frontend communicates with the backend through:

- **REST API**: For image uploads and analysis
- **WebSocket**: For real-time camera analysis
- **Form Data**: For file uploads with metadata
- **JSON**: For configuration and report data

## Error Handling

- Network errors are caught and displayed to users
- API failures show appropriate error messages
- WebSocket disconnections are handled gracefully
- Form validation prevents invalid submissions

## Development

### Available Scripts

- `npm run dev` - Start development server
- `npm run build` - Build for production
- `npm run start` - Start production server
- `npm run lint` - Run ESLint

### Code Style

- TypeScript for type safety
- Tailwind CSS for styling
- Framer Motion for animations
- Radix UI for accessible components

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test thoroughly
5. Submit a pull request

## License

This project is licensed under the MIT License.

## Support

For issues and questions:
1. Check the backend API is running
2. Verify environment configuration
3. Check browser console for errors
4. Review network requests in DevTools





