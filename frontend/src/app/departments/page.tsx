"use client";

const departmentPages = [
  { slug: "rd", name: "R&D Intelligence", icon: "🔬", questions: [
    "What ingredient trends are emerging in the skincare market?",
    "Which competitors are below ₹399 in the cleanser category?",
    "What white space opportunities exist in sunscreen products?",
  ]},
  { slug: "marketing", name: "Marketing Intelligence", icon: "📣", questions: [
    "What are the top SEO keywords for hair care products?",
    "Generate 5 campaign ideas for summer product launch",
    "What content topics are trending in beauty right now?",
  ]},
  { slug: "sales", name: "Sales Intelligence", icon: "📊", questions: [
    "Which products are top performers this quarter?",
    "What regions show highest demand growth?",
    "Which products need inventory restocking?",
  ]},
  { slug: "executive", name: "Executive AI", icon: "👔", questions: [
    "Give me today's business summary",
    "What are the top 3 business risks right now?",
    "What growth opportunities should we pursue?",
  ]},
  { slug: "social", name: "Social Listening", icon: "💬", questions: [
    "What is the sentiment around our brand this week?",
    "What are the most common customer complaints?",
    "How do we compare to competitors on social media?",
  ]},
];

export default function DepartmentsPage() {
  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold text-ink-primary">Department Intelligence</h1>

      <div className="grid grid-cols-2 gap-6">
        {departmentPages.map((dept) => (
          <div key={dept.slug} className="bg-surface border border-border-hairline rounded-lg p-6">
            <div className="flex items-center gap-3 mb-4">
              <span className="text-2xl">{dept.icon}</span>
              <h2 className="text-xl font-semibold text-ink-primary">{dept.name}</h2>
            </div>
            <div className="space-y-2">
              {dept.questions.map((q, i) => (
                <a
                  key={i}
                  href={`/query?dept=${dept.slug}&q=${encodeURIComponent(q)}`}
                  className="block p-3 bg-page rounded-md text-sm text-ink-secondary hover:text-ink-primary hover:bg-surface2 transition-colors"
                >
                  {q}
                </a>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
