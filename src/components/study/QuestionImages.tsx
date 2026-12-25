"use client"

import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "@/components/ui/dialog"

/**
 * Imagens do enunciado. Muitas são o recorte da questão inteira da prova oficial,
 * então aparecem na largura toda, sem limite de altura, e o toque abre a versão
 * ampliada com rolagem.
 */
export function QuestionImages({ images }: { images: string[] }) {
  if (images.length === 0) return null
  return (
    <div className="space-y-2">
      {images.map((src, i) => {
        const alt = images.length > 1 ? `Imagem ${i + 1} de ${images.length} da questão` : "Imagem da questão"
        return (
          <Dialog key={src}>
            <DialogTrigger asChild>
              <button
                type="button"
                aria-label={`Ampliar: ${alt}`}
                className="block w-full cursor-zoom-in overflow-hidden rounded-lg border bg-white"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={src} alt={alt} loading="lazy" className="mx-auto h-auto max-w-full" />
              </button>
            </DialogTrigger>
            <DialogContent
              aria-describedby={undefined}
              className="max-h-[95dvh] max-w-[min(96vw,1100px)] overflow-auto bg-white p-2 pt-12 text-black"
            >
              <DialogTitle className="sr-only">{alt}</DialogTitle>
              {/* No celular passa da largura da tela de propósito, para dar leitura. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={src} alt={alt} className="h-auto w-[180vw] max-w-none sm:w-full" />
            </DialogContent>
          </Dialog>
        )
      })}
    </div>
  )
}
