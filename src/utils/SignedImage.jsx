
import React, { useEffect, useState } from "react";
import {
  Image,
  View,
  Text,
  ActivityIndicator,
  StyleSheet,
} from "react-native";
import {getSignedReadUrl} from '../../services/api/upload';

// Cache signed URLs during the app session
const signedUrlCache = new Map();

const BUCKET_NAME = "coolie_bucket";

const SignedImage = ({
  src,
  style,
  resizeMode = "cover",
  placeholder = "No image",
  ...rest
}) => {
  const [url, setUrl] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => {
    let cancelled = false;

    const resolveUrl = async () => {
      if (!src) {
        setUrl(null);
        setError(false);
        return;
      }

      const trimmed = String(src).trim();

      setUrl(null);
      setError(false);

      // 1. Normal external URLs → render directly
      if (
        !trimmed.startsWith("http://storage.googleapis.com/") &&
        !trimmed.startsWith("https://storage.googleapis.com/")
      ) {
        setUrl(trimmed);
        return;
      }

      // 2. Check cache
      if (signedUrlCache.has(trimmed)) {
        setUrl(signedUrlCache.get(trimmed));
        return;
      }

      // 3. Extract storage path
      const cleanPath = trimmed.replace(
        new RegExp(
          `^https?://storage\\.googleapis\\.com/${BUCKET_NAME}/`
        ),
        ""
      );

      if (cleanPath === trimmed) {
        setError(true);
        return;
      }

      // 4. Fetch signed URL
      setLoading(true);

      try {         
        const res = await getSignedReadUrl(cleanPath)
        const signed = res?.url;
        console.log("rrr::",signed)

        if (!signed) {
          throw new Error("No signed URL returned");
        }

        signedUrlCache.set(trimmed, signed);

        if (!cancelled) {
          setUrl(signed);
        }
      } catch (err) {
        console.error(
          "SignedImage fetch failed:",
          cleanPath,
          err?.message
        );

        if (!cancelled) {
          setError(true);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    resolveUrl();

    return () => {
      cancelled = true;
    };
  }, [src]);

  // Loading
  if (loading) {
    return (
      <View style={[styles.placeholder, style]}>
        <ActivityIndicator size="small" color="#64748b" />
      </View>
    );
  }

  // Error / empty
  if (error || !url) {
    return (
      <View style={[styles.placeholder, style]}>
        <Text style={styles.placeholderText}>
          {placeholder}
        </Text>
      </View>
    );
  }

  // Success
  return (
    <Image
      source={{ uri: url }}
      style={style}
      resizeMode={resizeMode}
      onError={() => {
        setError(true);
        setUrl(null);
      }}
      {...rest}
    />
  );
};

const styles = StyleSheet.create({
  placeholder: {
    backgroundColor: "#f3f4f6",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  placeholderText: {
    color: "#9ca3af",
    fontSize: 11,
  },
});

export default SignedImage;
