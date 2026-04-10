
docs/analytics.md
Analytics dashboard — all 11 reports with chart types, data queries, and export specs.

Analytics Dashboard Layout
// Route: /analytics  (admin only)
// Layout: global date range picker at top right, applies to all charts
// Date range presets: This month | Last quarter | YTD | Last 12 months | Custom

// Report grid: 2-col layout on desktop, 1-col on mobile
// Each report is a ReportCard component:
<ReportCard
  title='Headcount Over Time'
  description='Monthly employee count trend'
  filters={<DepartmentFilter />}
  onExport={exportToCsv}
>
  <ResponsiveContainer width='100%' height={300}>
    <LineChart data={headcountData}>
      <XAxis dataKey='month' />
      <YAxis />
      <Tooltip />
      <Line type='monotone' dataKey='count' stroke='#3B82F6' strokeWidth={2} dot={false} />
    </LineChart>
  </ResponsiveContainer>
</ReportCard>

All 11 Reports
Report	Chart Type + Key Metrics
Headcount Over Time	LineChart — monthly total. Filter by dept. Show YoY delta.
Attrition Rate	BarChart — % leaving per quarter. Colour: voluntary=amber, involuntary=red.
Leave Usage by Type	StackedBarChart — days taken per type per month. Each type = its colorHex.
Absence Rate	LineChart — % working days lost. Red threshold line at company target.
Time to Hire	BarChart — avg days per role/dept. Filter by job title or dept.
Recruitment Funnel	HorizontalBarChart — candidate count per stage. Show drop-off %.
Headcount by Department	PieChart — % of workforce per dept. Click segment → filtered employee list.
Contract Expiry	Table — employees with end date in next 30/60/90 days. Urgency colour coding.
Onboarding Completion Rate	ProgressBar per cohort (hire month). Show % tasks done on time.
Performance Score Distribution	BellCurve / HistogramChart — score frequency. Overlay company avg line.
Probation Pass Rate	DonutChart — confirm/extend/terminate %. Filter by dept and period.

Export Requirements
// Every report has two export options:
// 1. CSV — use react-csv:
import { CSVLink } from 'react-csv';
<CSVLink data={reportData} filename={`${reportName}-${dateRange}.csv`}>
  <Button variant='outline'><Download size={16}/>Export CSV</Button>
</CSVLink>

// 2. PDF — use @react-pdf/renderer for formatted report PDF
// PDF includes: company logo, report title, date range, chart screenshot, data table
// Chart screenshot: use html2canvas on the chart container

// All exports include:
// - Company name + logo
// - Report name
// - Date range applied
// - Generated at timestamp
// - Filters applied
 
