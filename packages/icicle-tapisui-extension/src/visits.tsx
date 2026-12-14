import React, { useEffect } from 'react';
import type { Component, Extension } from '@tapis/tapisui-extensions-core';
import { useTapisConfig } from '@tapis/tapisui-hooks';

// Core exports neither type by name, so derive them instead of changing core.
type Service = Parameters<Extension['registerService']>[0];
type ComponentProps = React.ComponentProps<Extract<Component, React.FC<any>>>;

// ICICLE Insights counts which services people open and use. Counts only:
// Insights verifies the token, keeps one count per user per service a day,
// and stores no username, token or address.
// https://github.com/ICICLE-ai/icicle-insights/blob/main/docs/explanation/service-visits.md
const VISITS_URL = 'https://insights.pods.icicleai.tapis.io/api/visits';

type VisitEvent = 'opened' | 'used';

/**
 * Posts one visit. Fire-and-forget: it never delays or breaks the page, and
 * a refusal (an unlisted service, Insights unreachable) is ignored.
 *
 * Signed out, the request goes without a token; Insights counts it only for
 * public pages and keeps it apart from signed-in figures.
 */
export const sendVisit = (
  service: string,
  event: VisitEvent,
  accessToken?: string
): void => {
  fetch(VISITS_URL, {
    method: 'POST',
    keepalive: true,
    headers: {
      'Content-Type': 'application/json',
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
    },
    body: JSON.stringify({ service, event }),
  }).catch(() => {});
};

/** For a service to call where real use happens, such as a submitted job. */
export const trackUse = (service: string, accessToken?: string): void =>
  sendVisit(service, 'used', accessToken);

/** Wraps a service page so opening it posts one `opened` visit. */
const withVisit = (serviceID: string, Page: Component): Component => {
  const Tracked: React.FC<ComponentProps> = (props) => {
    const { accessToken } = useTapisConfig();
    const token = props.accessToken ?? accessToken?.access_token;
    useEffect(() => {
      sendVisit(serviceID, 'opened', token);
      // Once per mount, and again if the user signs in on the page.
    }, [token]);
    return <Page {...props} />;
  };
  Tracked.displayName = `WithVisit(${serviceID})`;
  return Tracked;
};

/**
 * Makes every service registered on `extension` from here on post a visit
 * when it opens, iframe or built-in. Call once, before any registerService.
 */
export const countVisits = (extension: Extension): void => {
  const register = extension.registerService.bind(extension);
  extension.registerService = (service: Service) =>
    register(
      service.component
        ? { ...service, component: withVisit(service.id, service.component) }
        : service
    );
};
