
docs/module-documents.md
Document template library, generation wizard, DocuSign integration, and document log.

Document Generation Wizard
// 4-step wizard with progress bar at top
// Persist across steps using React Hook Form with defaultValues

// Step 1 — Template Selector:
<TemplateGrid>
  {templates.map(template => (
    <TemplateCard
      key={template.id}
      selected={selectedTemplate?.id === template.id}
      onClick={() => setSelectedTemplate(template)}
    >
      <FileIcon format={template.format} />
      <h3>{template.name}</h3>
      <Badge>{template.category}</Badge>
      <p className='text-xs text-tertiary'>
        {template.placeholders.length} dynamic fields
      </p>
    </TemplateCard>
  ))}
</TemplateGrid>

// Step 2 — Employee Selector:
<EmployeeCombobox
  onSelect={(employee) => {
    setSelectedEmployee(employee);
    // auto-resolve all placeholders from employee data:
    setResolvedValues(resolvePlaceholders(template.placeholders, employee));
  }}
/>
<PlaceholderPreview values={resolvedValues} />

// Step 3 — Review & Edit (most important step):
// Show document preview in a scrollable panel
// On the right: editable fields for each placeholder
<div className='grid grid-cols-2 gap-6'>
  <DocumentPreview html={generatedHtml} className='h-[600px] overflow-y-auto border rounded-lg p-6' />
  <PlaceholderEditor
    fields={resolvedValues}
    onChange={(key, val) => updateResolvedValue(key, val)}
  />
</div>

// Step 4 — Send for Signature:
<SignatureProviderSelect
  options={['docusign','dropbox_sign','no_signature']}
  value={provider}
  onChange={setProvider}
/>
<Input label='Recipient email' value={employee.email} onChange={...} />
<Textarea label='Email message (optional)' />
<Checkbox label='CC me (HR admin)' />
<Button onClick={sendDocument} loading={sending}>Send Document</Button>

DocuSign Integration
// Use DocuSign Embedded Signing — NOT redirect flow
// Candidate/employee signs inside an iframe on your platform

// Server-side flow:
// 1. Create envelope via DocuSign API
// 2. Generate recipient view URL (embedded signing URL)
// 3. Return URL to client
// 4. Client opens in iframe or new tab
// 5. DocuSign webhook → POST /api/webhooks/docusign on completion
// 6. Webhook handler: update document status to 'signed', store signed PDF

// Webhook handler (app/api/webhooks/docusign/route.ts):
export async function POST(req: Request) {
  const body = await req.text();
  // Verify HMAC signature from DocuSign
  // Parse envelope status
  // If status === 'completed': update GeneratedDocument.signatureStatus
  // Download signed PDF from DocuSign, store in S3
  // Notify HR admin via in-app notification + email
}

// Placeholder resolution function:
function resolvePlaceholders(placeholders: string[], employee: Employee) {
  const map: Record<string, string> = {
    employee_name:      `${employee.firstName} ${employee.lastName}`,
    job_title:          employee.jobTitle,
    department:         employee.department.name,
    salary:             formatCurrency(employee.salary),
    start_date:         format(employee.startDate, 'dd MMMM yyyy'),
    contract_end_date:  employee.contractEndDate ? format(...) : 'N/A',
    manager_name:       employee.manager?.fullName ?? 'TBD',
    company_name:       company.name,
    today_date:         format(new Date(), 'dd MMMM yyyy'),
    notice_period:      employee.noticePeriod ?? 'As per contract',
  };
  return Object.fromEntries(placeholders.map(p => [p, map[p] ?? '']));
}
 
