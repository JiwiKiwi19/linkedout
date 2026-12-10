export default function Logo({ className = '' }: { className?: string }) {
  return <span className={`logo ${className}`}>Linked<span className="out">Out</span></span>
}
