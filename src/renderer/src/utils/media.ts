export function getPresetClassName(preset?: string): string {
  switch (preset) {
    case 'aurora-spectrum':
      return 'bg-preset-aurora-spectrum'
    case 'indigo-horizon':
      return 'bg-preset-indigo-horizon'
    case 'ember-glow':
      return 'bg-preset-ember-glow'
    case 'emerald-mist':
      return 'bg-preset-emerald-mist'
    case 'midnight-beams':
      return 'bg-preset-midnight-beams'
    case 'velvet-dusk':
      return 'bg-preset-velvet-dusk'
    default:
      return 'bg-preset-aurora-spectrum'
  }
}
