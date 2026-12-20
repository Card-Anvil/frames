import { Button, List } from "@chakra-ui/react";
import { Alert } from "@cardanvil/studio-ui/alert";
import { showError, showSuccess } from "@cardanvil/studio-ui/notify";
import { useEffect, useState } from "react";

import { sidecar } from "#/sidecar";
import type { ScaffoldStatus } from "#/sidecarProtocol";

/**
 * Offers to bring the open repository's setup (its scripts, workflows, and config) up to what
 * this Frame Studio makes, when it is behind; says nothing otherwise, or for a repository Frame
 * Studio didn't make.
 */
export function ScaffoldNotice() {
  const [status, setStatus] = useState<ScaffoldStatus>();
  const [updating, setUpdating] = useState(false);

  useEffect(() => {
    let live = true;
    sidecar.scaffoldStatus().then(
      (next) => {
        if (live) {
          setStatus(next);
        }
      },
      // Not knowing is no reason to interrupt: the notice only ever offers.
      () => undefined,
    );
    return () => {
      live = false;
    };
  }, []);

  if (status === undefined || !status.managed || status.pending.length === 0) {
    return null;
  }

  const update = async () => {
    setUpdating(true);
    try {
      setStatus(await sidecar.migrateScaffold());
      showSuccess("Updated the repository's setup", {
        description: "Commit the change with your next one.",
      });
    } catch (error) {
      showError("Couldn't update the repository's setup", error);
    } finally {
      setUpdating(false);
    }
  };

  return (
    <Alert
      status="info"
      borderRadius="0"
      title="This repository's setup is behind Frame Studio's"
      endElement={
        <Button size="sm" loading={updating} onClick={() => void update()}>
          Update it
        </Button>
      }
    >
      <List.Root ps="4">
        {status.pending.map((step) => (
          <List.Item key={step.to}>{step.summary}</List.Item>
        ))}
      </List.Root>
    </Alert>
  );
}
