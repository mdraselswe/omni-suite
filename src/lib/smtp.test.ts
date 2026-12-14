import { describe, expect, it } from "vitest";
import { smtpOptions } from "./smtp";

describe("smtpOptions", () => {
  it("passes the URL through when no separate credentials are set", () => {
    const url = "smtp://me%40x.com:secret@smtp.example.com:2525";
    expect(smtpOptions({ SMTP_URL: url, SMTP_USER: "", SMTP_PASSWORD: "" })).toBe(url);
  });

  it("uses separate credentials and strips any from the URL", () => {
    expect(
      smtpOptions({
        SMTP_URL: "smtp://old:KEY@smtp-relay.brevo.com:2525",
        SMTP_USER: " me@smtp-brevo.com ",
        SMTP_PASSWORD: " xsmtpsib-abc \n",
      }),
    ).toEqual({
      url: "smtp://smtp-relay.brevo.com:2525",
      auth: { user: "me@smtp-brevo.com", pass: "xsmtpsib-abc" },
    });
  });
});
