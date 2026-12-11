export type BlockType =
  | 'text'
  | 'image'
  | 'button'
  | 'list'
  | 'quote'
  | 'imageText'
  | 'card'
  | 'cardsGrid';

export type TemplateStatus = 'draft' | 'ready';

export interface GridCardItem {
  id: string;
  title: string;
  subtitle?: string;
  imageUrl?: string;
  bgColor: string;
  textColor: string;
  linkUrl?: string;
}

export interface EmailBlock {
  id: string;
  type: BlockType;
  title?: string;
  subtitle?: string;
  content?: string;
  url?: string;
  altText?: string;
  caption?: string;
  paddingTop?: number;
  paddingBottom?: number;
  buttonText?: string;
  fontSize?: string;
  fontColor?: string;
  titleFontSize?: string;
  titleColor?: string;
  fontFamily?: string;
  textAlign?: 'left' | 'center' | 'right';
  items?: string[];
  imagePosition?: 'left' | 'right' | 'top' | 'bottom';
  aspectRatio?: '1:1' | '16:9' | '4:3';
  imageMaxHeight?: number;
  imageCropPosition?: 'top' | 'center' | 'bottom';
  // Card colorido, destaque, selo, recorte PNG/GIF e grade
  bgColor?: string;
  borderColor?: string;
  borderStyle?: 'none' | 'solid' | 'dashed';
  borderRadius?: number;
  badgeText?: string;
  badgeBgColor?: string;
  badgeTextColor?: string;
  highlightText?: string;
  ctaText?: string;
  ctaUrl?: string;
  ctaBgColor?: string;
  ctaTextColor?: string;
  imageCutout?: boolean;
  gridColumns?: 2 | 3;
  gridItems?: GridCardItem[];
}

export interface SocialLinks {
  instagram: string;
  facebook: string;
  tiktok: string;
  whatsapp?: string;
  youtube?: string;
  linkedin?: string;
  spotify?: string;
  website: string;
}

export interface BrandSettings {
  id: string;
  name: string;
  slogan?: string;
  logoUrl: string;
  logoWidth?: number;
  headerType: 'logo' | 'banner' | 'bannerGif';
  bannerUrl?: string;
  bannerGifUrl?: string;
  bannerRounded?: boolean;
  primaryColor: string;
  secondaryColor: string;
  fontFamily: string;
  customFont: string;
  social?: SocialLinks;
}

export interface SavedTemplate {
  id: string;
  name: string;
  clientId: string;
  status: TemplateStatus;
  createdAt: number;
  updatedAt: number;
  subject: string;
  blocks: EmailBlock[];
  templateBgColor: string;
}

export interface AppState {
  activeBrandId: string;
  activeTemplateId: string | null;
  activeTemplateName: string;
  activeTemplateStatus: TemplateStatus;
  brands: BrandSettings[];
  blocks: EmailBlock[];
  social: SocialLinks;
  subject: string;
  previewMode: 'light' | 'dark';
  templateBgColor: string;
  savedTemplates: SavedTemplate[];
}
