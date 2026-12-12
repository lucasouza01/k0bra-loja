/*
 * Schema DDL executed at runtime on a fresh database (see ensureSeeded in
 * products.ts). Kept in sync with the Prisma migration SQL. Statements are split
 * on ";" and run idempotently (duplicate/already-exists errors are ignored), so
 * running it against an existing schema is a no-op. If the Prisma schema changes,
 * regenerate the migration and paste the new SQL here too.
 */
export const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS "Product" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "team" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "kit" TEXT NOT NULL,
    "season" TEXT NOT NULL,
    "priceEur" INTEGER NOT NULL,
    "stock" INTEGER NOT NULL DEFAULT 0,
    "isNew" BOOLEAN NOT NULL DEFAULT false,
    "sizes" TEXT[],
    "colorway" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Product_pkey" PRIMARY KEY ("id")
);
CREATE TABLE IF NOT EXISTS "Order" (
    "id" TEXT NOT NULL,
    "orderNumber" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "firstName" TEXT NOT NULL,
    "lastName" TEXT NOT NULL,
    "address" TEXT NOT NULL,
    "city" TEXT NOT NULL,
    "postal" TEXT NOT NULL,
    "country" TEXT NOT NULL,
    "deliveryMethod" TEXT NOT NULL DEFAULT 'standard',
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "subtotalEur" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Order_pkey" PRIMARY KEY ("id")
);
CREATE TABLE IF NOT EXISTS "OrderItem" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "productId" TEXT,
    "team" TEXT NOT NULL,
    "kit" TEXT NOT NULL,
    "season" TEXT NOT NULL,
    "size" TEXT NOT NULL,
    "patch" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "priceEur" INTEGER NOT NULL,
    "colorway" JSONB NOT NULL,
    CONSTRAINT "OrderItem_pkey" PRIMARY KEY ("id")
);
CREATE TABLE IF NOT EXISTS "Category" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "order" INTEGER NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Category_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "Product_slug_key" ON "Product"("slug");
CREATE INDEX IF NOT EXISTS "Product_category_idx" ON "Product"("category");
CREATE UNIQUE INDEX IF NOT EXISTS "Order_orderNumber_key" ON "Order"("orderNumber");
CREATE INDEX IF NOT EXISTS "OrderItem_orderId_idx" ON "OrderItem"("orderId");
CREATE TABLE IF NOT EXISTS "Setting" (
    "key" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    CONSTRAINT "Setting_pkey" PRIMARY KEY ("key")
);
CREATE UNIQUE INDEX IF NOT EXISTS "Category_slug_key" ON "Category"("slug");
ALTER TABLE "OrderItem" ADD CONSTRAINT "OrderItem_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "OrderItem" ADD COLUMN IF NOT EXISTS "nameOnShirt" TEXT;
ALTER TABLE "OrderItem" ADD COLUMN IF NOT EXISTS "numberOnShirt" TEXT;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "salePriceEur" INTEGER;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "imageUrl" TEXT;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "images" TEXT[] DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "costEur" INTEGER;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "sku" TEXT;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "status" TEXT NOT NULL DEFAULT 'active';
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "stockBySize" JSONB;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "collection" TEXT;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "league" TEXT;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "categories" TEXT[] DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "Category" ADD COLUMN IF NOT EXISTS "imageUrl" TEXT;
ALTER TABLE "Category" ADD COLUMN IF NOT EXISTS "kind" TEXT NOT NULL DEFAULT 'base';
ALTER TABLE "Category" ADD COLUMN IF NOT EXISTS "homeSection" TEXT;
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "trackingCode" TEXT;
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "carrier" TEXT;
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "notes" TEXT;
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "phone" TEXT;
CREATE INDEX IF NOT EXISTS "Product_status_idx" ON "Product"("status");
CREATE TABLE IF NOT EXISTS "User" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "User_email_key" ON "User"("email");
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "userId" TEXT;
CREATE INDEX IF NOT EXISTS "Order_userId_idx" ON "Order"("userId");
CREATE TABLE IF NOT EXISTS "Discount" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "value" INTEGER NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Discount_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "Discount_code_key" ON "Discount"("code");
ALTER TABLE "Discount" ADD COLUMN IF NOT EXISTS "freeShipping" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Discount" ADD COLUMN IF NOT EXISTS "endsAt" TIMESTAMP(3);
ALTER TABLE "Discount" ADD COLUMN IF NOT EXISTS "minSubtotalEur" INTEGER;
ALTER TABLE "Discount" ADD COLUMN IF NOT EXISTS "maxUses" INTEGER;
ALTER TABLE "Discount" ADD COLUMN IF NOT EXISTS "usedCount" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Discount" ADD COLUMN IF NOT EXISTS "minItems" INTEGER;
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "discountCode" TEXT;
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "discountEur" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "revolutOrderId" TEXT;
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "rewardCode" TEXT;
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "recoveryCode" TEXT;
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "shippingEur" INTEGER NOT NULL DEFAULT 0;
CREATE TABLE IF NOT EXISTS "Review" (
    "id" TEXT NOT NULL,
    "productName" TEXT NOT NULL,
    "author" TEXT NOT NULL,
    "rating" INTEGER NOT NULL DEFAULT 5,
    "title" TEXT,
    "text" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "order" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Review_pkey" PRIMARY KEY ("id")
);
ALTER TABLE "Review" ADD COLUMN IF NOT EXISTS "imageUrl" TEXT;
ALTER TABLE "Review" ADD COLUMN IF NOT EXISTS "orderNumber" TEXT;
ALTER TABLE "Review" ADD COLUMN IF NOT EXISTS "moreProducts" TEXT[] DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "marketingOptIn" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "locale" TEXT NOT NULL DEFAULT 'en';
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "locale" TEXT NOT NULL DEFAULT 'en';
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "stockDeducted" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "paidAt" TIMESTAMP(3);
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "deliveredAt" TIMESTAMP(3);
CREATE TABLE IF NOT EXISTS "EmailLog" (
    "id" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "refKey" TEXT NOT NULL,
    "to" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "error" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "EmailLog_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "EmailLog_kind_refKey_key" ON "EmailLog"("kind", "refKey");
CREATE INDEX IF NOT EXISTS "EmailLog_createdAt_idx" ON "EmailLog"("createdAt");
CREATE TABLE IF NOT EXISTS "AnalyticsEvent" (
    "id" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "path" TEXT,
    "referrer" TEXT,
    "source" TEXT,
    "medium" TEXT,
    "campaign" TEXT,
    "country" TEXT,
    "value" INTEGER,
    "ref" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AnalyticsEvent_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "AnalyticsEvent_createdAt_idx" ON "AnalyticsEvent"("createdAt");
CREATE INDEX IF NOT EXISTS "AnalyticsEvent_sessionId_idx" ON "AnalyticsEvent"("sessionId");
CREATE INDEX IF NOT EXISTS "AnalyticsEvent_type_createdAt_idx" ON "AnalyticsEvent"("type", "createdAt");
CREATE TABLE IF NOT EXISTS "ContactMessage" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT,
    "message" TEXT NOT NULL,
    "handled" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ContactMessage_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "ContactMessage_createdAt_idx" ON "ContactMessage"("createdAt");
CREATE TABLE IF NOT EXISTS "Affiliate" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "handle" TEXT NOT NULL,
    "name" TEXT NOT NULL DEFAULT '',
    "token" TEXT NOT NULL,
    "email" TEXT,
    "payoutMethod" TEXT,
    "payoutDetails" TEXT,
    "locale" TEXT NOT NULL DEFAULT 'en',
    "termsAcceptedAt" TIMESTAMP(3),
    "active" BOOLEAN NOT NULL DEFAULT true,
    "forfeited" BOOLEAN NOT NULL DEFAULT false,
    "endedAt" TIMESTAMP(3),
    "endedReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Affiliate_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "Affiliate_code_key" ON "Affiliate"("code");
CREATE UNIQUE INDEX IF NOT EXISTS "Affiliate_token_key" ON "Affiliate"("token");
CREATE TABLE IF NOT EXISTS "AffiliatePayout" (
    "id" TEXT NOT NULL,
    "affiliateId" TEXT NOT NULL,
    "amountEur" INTEGER NOT NULL,
    "note" TEXT,
    "paidAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AffiliatePayout_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "AffiliatePayout_affiliateId_idx" ON "AffiliatePayout"("affiliateId");
ALTER TABLE "AffiliatePayout" ADD CONSTRAINT "AffiliatePayout_affiliateId_fkey" FOREIGN KEY ("affiliateId") REFERENCES "Affiliate"("id") ON DELETE CASCADE ON UPDATE CASCADE;
CREATE TABLE IF NOT EXISTS "AffiliateVisit" (
    "affiliateId" TEXT NOT NULL,
    "day" TEXT NOT NULL,
    "count" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "AffiliateVisit_pkey" PRIMARY KEY ("affiliateId", "day")
);
ALTER TABLE "AffiliateVisit" ADD CONSTRAINT "AffiliateVisit_affiliateId_fkey" FOREIGN KEY ("affiliateId") REFERENCES "Affiliate"("id") ON DELETE CASCADE ON UPDATE CASCADE;
CREATE TABLE IF NOT EXISTS "Prospect" (
    "id" TEXT NOT NULL,
    "handle" TEXT NOT NULL,
    "name" TEXT NOT NULL DEFAULT '',
    "bio" TEXT NOT NULL DEFAULT '',
    "followers" INTEGER,
    "engagementPct" DOUBLE PRECISION,
    "lastPostAt" TIMESTAMP(3),
    "lang" TEXT NOT NULL DEFAULT 'en',
    "region" TEXT,
    "score" INTEGER,
    "scoreNote" TEXT NOT NULL DEFAULT '',
    "stage" TEXT NOT NULL DEFAULT 'found',
    "tags" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "dmDraft" TEXT NOT NULL DEFAULT '',
    "followupDraft" TEXT NOT NULL DEFAULT '',
    "source" TEXT NOT NULL DEFAULT 'manual',
    "queuedFor" TEXT,
    "dmSentAt" TIMESTAMP(3),
    "followupSentAt" TIMESTAMP(3),
    "nextActionAt" TIMESTAMP(3),
    "affiliateId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Prospect_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "Prospect_handle_key" ON "Prospect"("handle");
CREATE UNIQUE INDEX IF NOT EXISTS "Prospect_affiliateId_key" ON "Prospect"("affiliateId");
CREATE INDEX IF NOT EXISTS "Prospect_stage_idx" ON "Prospect"("stage");
CREATE INDEX IF NOT EXISTS "Prospect_queuedFor_idx" ON "Prospect"("queuedFor");
CREATE TABLE IF NOT EXISTS "ProspectEvent" (
    "id" TEXT NOT NULL,
    "prospectId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "text" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ProspectEvent_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "ProspectEvent_prospectId_createdAt_idx" ON "ProspectEvent"("prospectId", "createdAt");
ALTER TABLE "ProspectEvent" ADD CONSTRAINT "ProspectEvent_prospectId_fkey" FOREIGN KEY ("prospectId") REFERENCES "Prospect"("id") ON DELETE CASCADE ON UPDATE CASCADE;
CREATE TABLE IF NOT EXISTS "ReplyTemplate" (
    "id" TEXT NOT NULL,
    "question" TEXT NOT NULL,
    "answers" JSONB NOT NULL,
    "order" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ReplyTemplate_pkey" PRIMARY KEY ("id")
);
CREATE TABLE IF NOT EXISTS "Lead" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "source" TEXT NOT NULL DEFAULT 'scratch',
    "code" TEXT,
    "marketingOptIn" BOOLEAN NOT NULL DEFAULT false,
    "locale" TEXT NOT NULL DEFAULT 'en',
    "country" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Lead_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "Lead_email_key" ON "Lead"("email");
CREATE INDEX IF NOT EXISTS "Lead_createdAt_idx" ON "Lead"("createdAt");
CREATE TABLE IF NOT EXISTS "TikTokAccount" (
    "id" TEXT NOT NULL,
    "openId" TEXT NOT NULL,
    "displayName" TEXT NOT NULL DEFAULT '',
    "avatarUrl" TEXT,
    "accessToken" TEXT NOT NULL,
    "refreshToken" TEXT NOT NULL,
    "accessExpiresAt" TIMESTAMP(3) NOT NULL,
    "refreshExpiresAt" TIMESTAMP(3) NOT NULL,
    "scope" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "TikTokAccount_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "TikTokAccount_openId_key" ON "TikTokAccount"("openId");
CREATE TABLE IF NOT EXISTS "TikTokPost" (
    "id" TEXT NOT NULL,
    "caption" TEXT NOT NULL DEFAULT '',
    "videoUrl" TEXT NOT NULL,
    "videoSize" INTEGER NOT NULL DEFAULT 0,
    "videoType" TEXT NOT NULL DEFAULT 'video/mp4',
    "privacyLevel" TEXT NOT NULL,
    "allowComment" BOOLEAN NOT NULL DEFAULT false,
    "allowDuet" BOOLEAN NOT NULL DEFAULT false,
    "allowStitch" BOOLEAN NOT NULL DEFAULT false,
    "brandOrganic" BOOLEAN NOT NULL DEFAULT false,
    "brandContent" BOOLEAN NOT NULL DEFAULT false,
    "scheduledAt" TIMESTAMP(3) NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'SCHEDULED',
    "publishId" TEXT,
    "postId" TEXT,
    "error" TEXT,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "postedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "TikTokPost_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "TikTokPost_status_scheduledAt_idx" ON "TikTokPost"("status", "scheduledAt");
ALTER TABLE "TikTokPost" ADD COLUMN IF NOT EXISTS "kind" TEXT NOT NULL DEFAULT 'video';
ALTER TABLE "TikTokPost" ADD COLUMN IF NOT EXISTS "title" TEXT NOT NULL DEFAULT '';
ALTER TABLE "TikTokPost" ADD COLUMN IF NOT EXISTS "photoIds" TEXT[] DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "TikTokPost" ADD COLUMN IF NOT EXISTS "autoMusic" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "TikTokPost" ADD COLUMN IF NOT EXISTS "sourceUrl" TEXT;
CREATE TABLE IF NOT EXISTS "TikTokMedia" (
    "id" TEXT NOT NULL,
    "kind" TEXT NOT NULL DEFAULT 'slide',
    "mime" TEXT NOT NULL DEFAULT 'image/jpeg',
    "data" BYTEA NOT NULL,
    "size" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "TikTokMedia_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "TikTokMedia_kind_idx" ON "TikTokMedia"("kind");
CREATE TABLE IF NOT EXISTS "InstagramAccount" (
    "id" TEXT NOT NULL,
    "igUserId" TEXT NOT NULL,
    "username" TEXT NOT NULL DEFAULT '',
    "accountType" TEXT NOT NULL DEFAULT '',
    "accessToken" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "InstagramAccount_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "InstagramAccount_igUserId_key" ON "InstagramAccount"("igUserId");
CREATE TABLE IF NOT EXISTS "InstagramPost" (
    "id" TEXT NOT NULL,
    "caption" TEXT NOT NULL DEFAULT '',
    "photoIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "coverId" TEXT,
    "sourceUrl" TEXT,
    "scheduledAt" TIMESTAMP(3) NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'SCHEDULED',
    "containerId" TEXT,
    "mediaId" TEXT,
    "permalink" TEXT,
    "error" TEXT,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "postedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "InstagramPost_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "InstagramPost_status_scheduledAt_idx" ON "InstagramPost"("status", "scheduledAt");
ALTER TABLE "InstagramPost" ADD COLUMN IF NOT EXISTS "kind" TEXT NOT NULL DEFAULT 'carousel';
ALTER TABLE "InstagramPost" ADD COLUMN IF NOT EXISTS "mode" TEXT NOT NULL DEFAULT 'auto';
ALTER TABLE "InstagramPost" ADD COLUMN IF NOT EXISTS "ytStatus" TEXT;
ALTER TABLE "InstagramPost" ADD COLUMN IF NOT EXISTS "ytVideoId" TEXT;
ALTER TABLE "InstagramPost" ADD COLUMN IF NOT EXISTS "ytError" TEXT;
ALTER TABLE "InstagramPost" ADD COLUMN IF NOT EXISTS "ytAttempts" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "InstagramPost" ADD COLUMN IF NOT EXISTS "ytAt" TIMESTAMP(3);
ALTER TABLE "InstagramPost" ADD COLUMN IF NOT EXISTS "videoUrl" TEXT;
ALTER TABLE "InstagramPost" ADD COLUMN IF NOT EXISTS "coverMediaId" TEXT;
ALTER TABLE "InstagramPost" ADD COLUMN IF NOT EXISTS "thumbOffsetMs" INTEGER;
`;
