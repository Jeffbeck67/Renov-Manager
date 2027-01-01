import type {NextConfig} from 'next';

const font='./node_modules/@expo-google-fonts/noto-sans-arabic/400Regular/NotoSansArabic_400Regular.ttf';
const config:NextConfig={
  outputFileTracingIncludes:{
    '/api/reception-pdf':[font],
    '/api/chantier-export':[font],
    '/reception-signature':[font],
    '/api/pdf-worker':['./node_modules/pdfjs-dist/build/pdf.worker.min.mjs'],
  },
};
export default config;
