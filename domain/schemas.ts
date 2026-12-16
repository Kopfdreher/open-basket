import { z } from 'zod';

export const NutriScoreGradeSchema = z.enum(['a', 'b', 'c', 'd', 'e']);
export type NutriScoreGrade = z.infer<typeof NutriScoreGradeSchema>;

export const NovaGroupSchema = z.union([
  z.literal(1),
  z.literal(2),
  z.literal(3),
  z.literal(4),
]);
export type NovaGroup = z.infer<typeof NovaGroupSchema>;

export const GreenScoreGradeSchema = z.enum(['a', 'b', 'c', 'd', 'e']);
export type GreenScoreGrade = z.infer<typeof GreenScoreGradeSchema>;

export const ProductMatchSourceSchema = z.enum([
  'open_food_facts',
  'produce_reference',
  'manual',
  'unmatched',
]);
export type ProductMatchSource = z.infer<typeof ProductMatchSourceSchema>;

export const BasketItemSchema = z.object({
  id: z.string().min(1),
  rawName: z.string().min(1),
  normalizedName: z.string().optional(),
  quantity: z.number().positive().default(1),
  unitPrice: z.number().nonnegative().optional(),
  totalPrice: z.number().nonnegative().optional(),
  barcode: z.string().optional(),
  productName: z.string().optional(),
  brands: z.string().optional(),
  imageUrl: z.string().url().optional(),
  nutriScore: NutriScoreGradeSchema.optional(),
  novaGroup: NovaGroupSchema.optional(),
  greenScore: GreenScoreGradeSchema.optional(),
  matchSource: ProductMatchSourceSchema.default('unmatched'),
  isProduce: z.boolean().default(false),
  categories: z.array(z.string()).optional(),
});
export type BasketItem = z.infer<typeof BasketItemSchema>;

export const ShopLocationSchema = z.object({
  name: z.string().min(1),
  osmId: z.string().optional(),
  osmType: z.string().optional(),
  address: z.string().optional(),
  city: z.string().optional(),
  country: z.string().optional(),
  latitude: z.number().optional(),
  longitude: z.number().optional(),
});
export type ShopLocation = z.infer<typeof ShopLocationSchema>;

export const ExtractedReceiptItemSchema = z.object({
  rawName: z.string().min(1),
  quantity: z.number().positive().default(1),
  unitPrice: z.number().nonnegative().optional(),
  totalPrice: z.number().nonnegative().optional(),
});
export type ExtractedReceiptItem = z.infer<typeof ExtractedReceiptItemSchema>;

export const ExtractedReceiptSchema = z.object({
  merchantName: z.string().optional(),
  merchantAddress: z.string().optional(),
  purchaseDate: z.string().optional(),
  currency: z.string().default('EUR'),
  totalAmount: z.number().nonnegative().optional(),
  items: z.array(ExtractedReceiptItemSchema),
});
export type ExtractedReceipt = z.infer<typeof ExtractedReceiptSchema>;

export const BasketScoreSummarySchema = z.object({
  totalItems: z.number().int().nonnegative(),
  matchedItems: z.number().int().nonnegative(),
  coverageRatio: z.number().min(0).max(1),
  nutriScoreAverage: z.number().min(1).max(5).nullable(),
  nutriScoreGrade: NutriScoreGradeSchema.nullable(),
  novaAverage: z.number().min(1).max(4).nullable(),
  greenScoreAverage: z.number().min(1).max(5).nullable(),
  greenScoreGrade: GreenScoreGradeSchema.nullable(),
  nutriScoreDistribution: z.record(NutriScoreGradeSchema, z.number().int().nonnegative()),
  novaDistribution: z.record(z.enum(['1', '2', '3', '4']), z.number().int().nonnegative()),
  greenScoreDistribution: z.record(GreenScoreGradeSchema, z.number().int().nonnegative()),
  overallScore: z.number().min(0).max(100).nullable(),
});
export type BasketScoreSummary = z.infer<typeof BasketScoreSummarySchema>;
