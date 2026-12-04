export const PALETTE = [
  { hex: '#F2619C', name: 'Raspberry Rose' },
  { hex: '#E7BEF8', name: 'Soft Lilac' },
  { hex: '#93ABD9', name: 'Blueberry Milk' },
  { hex: '#EDE986', name: 'Lemon Cream' },
  { hex: '#F9B8A6', name: 'Pêssego' },
  { hex: '#A8DCC0', name: 'Menta' },
  { hex: '#F6CF7A', name: 'Mel' },
  { hex: '#C9C2B8', name: 'Areia' },
]
export const NEUTRAL = '#EFEAE2'

// texto escuro ou claro conforme a luminância do fundo (contraste WCAG)
function lum(hex) {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
}
export const inkOn = (hex) => (lum(hex || NEUTRAL) > 0.18 ? '#1E1A1D' : '#FFFFFF')
export const softOf = (hex, a = 0.22) => {
  const h = hex || NEUTRAL
  return `rgba(${parseInt(h.slice(1, 3), 16)}, ${parseInt(h.slice(3, 5), 16)}, ${parseInt(h.slice(5, 7), 16)}, ${a})`
}
