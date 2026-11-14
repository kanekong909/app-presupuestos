// Un importe que «cuenta» hasta su valor (como en las apps de banca), con las cifras alineadas.
import { animate, useMotionValue, useTransform, motion } from 'motion/react'
import { useEffect } from 'react'
import { eur } from '../lib/formato'

export function NumeroAnimado({ valor, className }: { valor: number; className?: string }) {
  const v = useMotionValue(0)
  const texto = useTransform(v, (x) => eur(Math.round(x * 100) / 100))
  useEffect(() => {
    const control = animate(v, valor, { duration: 1.1, ease: [0.16, 1, 0.3, 1] })
    return () => control.stop()
  }, [valor, v])
  return <motion.span className={'cifras ' + (className ?? '')}>{texto}</motion.span>
}
