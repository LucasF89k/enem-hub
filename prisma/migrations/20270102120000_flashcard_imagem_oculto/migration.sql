-- Só adiciona colunas: o código em produção continua funcionando antes do deploy.
ALTER TABLE "Flashcard"
  ADD COLUMN "image" TEXT,
  ADD COLUMN "imageCredit" TEXT,
  ADD COLUMN "aiGenerated" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "hiddenReason" TEXT;
