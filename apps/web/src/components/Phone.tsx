import Image from 'next/image';

/** A screenshot of the app in a simple phone frame. Screenshots are 600×1304 webp. */
export function Phone({
  src,
  alt,
  className = '',
  priority = false,
}: {
  src: string;
  alt: string;
  className?: string;
  priority?: boolean;
}) {
  return (
    <div
      className={`overflow-hidden rounded-[2.2rem] border border-white/15 bg-black p-1.5 ${className}`}
    >
      <Image
        src={src}
        alt={alt}
        width={600}
        height={1304}
        priority={priority}
        sizes="(min-width: 640px) 280px, 60vw"
        className="h-auto w-full rounded-[1.8rem]"
      />
    </div>
  );
}

