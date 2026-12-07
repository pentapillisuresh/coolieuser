
import { useEffect, useState } from "react";
import { JobStatusUpdate, socketService, WorkerLocation } from "../../services/websocket/socket";

export const useBookingTracking = (
  bookingId?: number
) => {
  const [workerLocation, setWorkerLocation] =
    useState<WorkerLocation | null>(null);

  const [jobStatus, setJobStatus] =
    useState<JobStatusUpdate | null>(null);

  const [connected, setConnected] = useState(
    socketService.isConnected()
  );

  useEffect(() => {
    if (!bookingId) return;

    let mounted = true;

    const onWorkerLocation = (data: WorkerLocation) => {
      if (!mounted) return;

      if (Number(data.bookingId) !== Number(bookingId)) {
        return;
      }

      setWorkerLocation(data);
    };

    const onJobStatus = (data: JobStatusUpdate) => {
      if (!mounted) return;

      if (Number(data.bookingId) !== Number(bookingId)) {
        return;
      }
      setJobStatus(data);
    };

    const unsubscribeLocation = socketService.on(
      "worker-location",
      onWorkerLocation
    );

    const unsubscribeStatus = socketService.on(
      "job-status-update",
      onJobStatus
    );

    const socket = socketService.getSocket();

    const updateConnection = () => {
      if (mounted) {
        setConnected(socketService.isConnected());
      }
    };

    socket?.on("connect", updateConnection);
    socket?.on("disconnect", updateConnection);

    socketService.joinBooking(bookingId)
      .then(updateConnection)
      .catch((error) => {
        console.warn("Unable to join booking:", error);
      });

    return () => {
      mounted = false;

      unsubscribeLocation();
      unsubscribeStatus();

      socket?.off("connect", updateConnection);
      socket?.off("disconnect", updateConnection);

      socketService.leaveBooking(bookingId);
    };
  }, [bookingId]);

  return {
    workerLocation,
    jobStatus,
    isConnected: connected,
  };
};
