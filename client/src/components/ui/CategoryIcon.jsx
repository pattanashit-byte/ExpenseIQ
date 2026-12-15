import { getCategoryIconComponent } from '../../utils/categoryIcons';

export function CategoryIcon({
  icon = 'Tag',
  color = '#6366f1',
  size = 'md',
  className = '',
}) {
  const Icon = getCategoryIconComponent(icon);
  const boxClass =
    size === 'sm'
      ? 'h-7 w-7 rounded-xl'
      : size === 'lg'
        ? 'h-11 w-11 rounded-2xl'
        : 'h-9 w-9 rounded-2xl';
  const iconClass =
    size === 'sm' ? 'h-3.5 w-3.5' : size === 'lg' ? 'h-5 w-5' : 'h-4 w-4';

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center ring-1 ${boxClass} ${className}`}
      style={{
        backgroundColor: `${color}1f`,
        color,
        borderColor: `${color}38`,
      }}
      aria-hidden="true"
    >
      <Icon className={iconClass} />
    </span>
  );
}

export default CategoryIcon;
