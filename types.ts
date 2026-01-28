
export type BlockType = 'text' | 'image' | 'button' | 'list' | 'quote' | 'imageText';

export interface EmailBlock {
  id: string;
  type: BlockType;
  title?: string;
  content?: string;
  url?: string; 
  altText?: string;
  caption?: string;
  paddingTop?: number;
  paddingBottom?: number;
  buttonText?: string;
  fontSize?: string;
  fontColor?: string;
  textAlign?: 'left' | 'center' | 'right';
  items?: string[];
  imagePosition?: 'left' | 'right';
  aspectRatio?: '1:1' | '16:9' | '4:3';
}

export interface SocialLinks {
  instagram: string;
  facebook: string;
  tiktok: string;
  website: string;
}

export interface BrandSettings {
  id: string;
  name: string;
  slogan?: string;
  logoUrl: string;
  headerType: 'logo' | 'banner';
  bannerUrl?: string;
  primaryColor: string;
  secondaryColor: string;
  fontFamily: string;
  customFont: string;
}

export interface SavedTemplate {
  id: string;
  name: string;
  createdAt: number;
  subject: string;
  blocks: EmailBlock[];
  templateBgColor: string;
}

export interface AppState {
  activeBrandId: string;
  brands: BrandSettings[];
  blocks: EmailBlock[];
  social: SocialLinks;
  subject: string;
  previewMode: 'light' | 'dark';
  templateBgColor: string;
  savedTemplates: SavedTemplate[]; // Galeria de modelos
}
