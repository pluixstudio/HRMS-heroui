import { PageHeader } from "@/components/layout/PageHeader";
import {Card, CardBody, CardDescription, CardHeader} from "@/components/ui/card";

export default function IntegrationsSettingsPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Integrations"
        description="Connect email, ATS, and other external services."
      />
      <Card>
        <CardHeader>
          <h3 className="text-lg font-semibold leading-none tracking-tight">Coming soon</h3>
          <CardDescription>
            Integration settings will let you connect calendars, SSO, and
            third-party tools. This page is a placeholder for the next release.
          </CardDescription>
        </CardHeader>
        <CardBody>
          <p className="text-sm text-gray-600">
            Contact your administrator if you need a specific integration enabled
            today.
          </p>
        </CardBody>
      </Card>
    </div>
  );
}
