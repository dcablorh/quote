
import Link from "next/link";
import { Card } from "@sealquote/ui";
import { can, type Role } from "@sealquote/domain";

export type RestrictedPage = "analytics" | "new-request" | "maker" | "request";

const COPY: Record<RestrictedPage, { title: string; text: string }> = {
  analytics: {
    title: "You can't view trading results with this role",
    text: "This page is for the business's trader, admin, risk and approval roles. To see it, choose one of those people from the menu at the top.",
  },
  "new-request": {
    title: "You can't create a price request with this role",
    text: "Only the business's trader or admin can ask dealers for prices. Choose one of those people from the menu at the top, or go back to your requests.",
  },
  maker: {
    title: "This page is for dealers",
    text: "Choose a dealer from the menu at the top to send or show offers.",
  },
  request: {
    title: "This request isn't available",
    text: "The request may not exist, or the person you chose may not be allowed to see it. Choose another request, or switch to a different person from the menu at the top.",
  },
};

export function AccessNotice({ page, role }: { page: RestrictedPage; role?: Role }) {
  const copy = COPY[page];
  const dealer = role === "maker" && page !== "maker" && can(role, "rfq:commit");
  return (
    <Card title={copy.title}>
      <div className="space-y-4">
        <p className="text-sm">{copy.text}</p>
        <Link href={dealer ? "/maker" : "/terminal"} className="underline">
          {dealer ? "Go to the dealer page" : "Back to requests"}
        </Link>
      </div>
    </Card>
  );
}
