// Фонддун белгиси — кочкор мүйүз (визитка сайттагыдай)
export default function BrandMark({ className = 'size-9' }) {
  return (
    <svg className={className} viewBox="0 0 64 64" aria-hidden="true">
      <rect width="64" height="64" rx="32" fill="#009746" />
      <path d="M32 50V32C32 22 22 18 22 25C22 30 27 30 27 27 M32 32C32 22 42 18 42 25C42 30 37 30 37 27" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
}
