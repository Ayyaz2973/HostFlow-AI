import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import LanguageDetector from 'i18next-browser-languagedetector';

const resources = {
  en: {
    translation: {
      "app_name": "HostFlow AI",
      "tagline": "The Ultimate Content Studio for Hosts",
      "generate_listing": "Generate Listing",
      "welcome_letter": "Welcome Letter",
      "guidebook": "Local Guidebook",
      "social_media": "Social Content",
      "marketing": "Marketing",
      "property_type": "Property Type",
      "location": "Location",
      "vibe_label": "Vibe / Style",
      "features_label": "Key Features",
      "audience_label": "Target Audience",
      "output_language": "Output Language",
      "generate_btn": "Generate Content",
      "generating": "Generating...",
      "settings": "Settings",
      "languages": {
        "en": "English",
        "es": "Spanish",
        "fr": "French",
        "de": "German",
        "zh": "Chinese",
        "ar": "Arabic"
      }
    }
  },
  es: {
    translation: {
      "app_name": "HostFlow AI",
      "tagline": "El estudio de contenido definitivo para anfitriones",
      "generate_listing": "Generar Anuncio",
      "welcome_letter": "Carta de Bienvenida",
      "guidebook": "Guía Local",
      "social_media": "Contenido Social",
      "marketing": "Marketing",
      "property_type": "Tipo de Propiedad",
      "location": "Ubicación",
      "vibe_label": "Vibrante / Estilo",
      "features_label": "Características Clave",
      "audience_label": "Audiencia Objetivo",
      "output_language": "Idioma de Salida",
      "generate_btn": "Generar Contenido",
      "generating": "Generando...",
      "settings": "Configuración",
      "languages": {
        "en": "Inglés",
        "es": "Español",
        "fr": "Francés",
        "de": "Alemán",
        "zh": "Chino",
        "ar": "Árabe"
      }
    }
  }
};

i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources,
    fallbackLng: 'en',
    interpolation: {
      escapeValue: false,
    },
  });

export default i18n;
