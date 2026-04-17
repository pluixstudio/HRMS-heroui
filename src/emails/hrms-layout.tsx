import {
  Body,
  Container,
  Head,
  Html,
  Preview,
  Section,
  Text,
} from "@react-email/components";
import * as React from "react";

export function HrmsEmailLayout({
  preview,
  title,
  children,
}: {
  preview: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <Html lang="en">
      <Head />
      <Preview>{preview}</Preview>
      <Body style={main}>
        <Container style={container}>
          <Section>
            <Text style={logo}>HRMS</Text>
            <Text style={h1}>{title}</Text>
            {children}
            <Text style={footer}>
              This message was sent by your HR system. Please do not reply
              directly to this email.
            </Text>
          </Section>
        </Container>
      </Body>
    </Html>
  );
}

const main = {
  backgroundColor: "#f8fafc",
  fontFamily:
    'DM Sans, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
};

const container = {
  margin: "0 auto",
  padding: "24px 16px 48px",
  maxWidth: "560px",
};

const logo = {
  color: "#2E7D32",
  fontSize: "14px",
  fontWeight: 700 as const,
  marginBottom: "8px",
};

const h1 = {
  color: "#111827",
  fontSize: "22px",
  fontWeight: 600 as const,
  lineHeight: "1.3",
  margin: "0 0 16px",
};

const footer = {
  color: "#6b7280",
  fontSize: "12px",
  lineHeight: "1.5",
  marginTop: "32px",
};
