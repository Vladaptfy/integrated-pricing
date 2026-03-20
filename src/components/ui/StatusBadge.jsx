export default function StatusBadge({ status }) {
  const map = {
    Active: "border font-medium",
    Expired: "bg-red-100 text-red-600 border-red-200",
    Pending: "bg-amber-100 text-amber-700 border-amber-200",
    Superseded: "bg-gray-100 text-gray-500 border-gray-200",
    Draft: "bg-gray-100 text-gray-600 border-gray-200",
    "Under Review": "bg-blue-100 text-blue-700 border-blue-200",
    Approved: "bg-emerald-100 text-emerald-700 border-emerald-200",
    Rejected: "bg-red-100 text-red-600 border-red-200",
    Published: "bg-purple-100 text-purple-700 border-purple-200",
    Effective: "bg-teal-100 text-teal-700 border-teal-200",
  };
  const isActive = status === "Active";
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border ${map[status] || "bg-gray-100 text-gray-500"}`}
      style={isActive ? { background: "#becd3425", borderColor: "#becd34", color: "#6b7a00" } : {}}
    >
      {status}
    </span>
  );
}