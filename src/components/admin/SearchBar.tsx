import { FaSearch, FaTimes } from "react-icons/fa";

interface SearchBarProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}

/**
 * Search bar untuk tabel admin (Projects, Certificates, Experiences, Skills).
 * Dipakai bersama komponen Pagination -- parent bertanggung jawab
 * mereset halaman ke 1 setiap kali `onChange` dipanggil.
 */
export default function SearchBar({
  value,
  onChange,
  placeholder = "Cari...",
}: SearchBarProps) {
  return (
    <div className="relative w-full sm:w-80">
      <FaSearch
        className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
        size={14}
      />
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full rounded-xl border border-slate-200 bg-white pl-10 pr-10 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-cyan-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/20 transition"
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange("")}
          aria-label="Bersihkan pencarian"
          className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 p-1"
        >
          <FaTimes size={13} />
        </button>
      )}
    </div>
  );
}
