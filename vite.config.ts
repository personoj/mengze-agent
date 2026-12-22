import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
export default defineConfig({
  plugins: [react()],
  build: {
    target:'es2022', reportCompressedSize:false, chunkSizeWarningLimit:780,
    // The UI, shared decision rules and React runtime change independently.
    // Heavy renderers are still loaded only when an exhibit needs them.
    rolldownOptions:{output:{codeSplitting:{groups:[
      {name:'runtime',test:/[\\/]node_modules[\\/](react-dom|react|scheduler|lucide-react)[\\/]/},
      {name:'analysis',test:/[\\/]shared[\\/][^\\/]+\.ts$/},
    ]}}},
  },
  logLevel:'warn',
})
