import { useCallback, useEffect, useState } from 'react';
import { toApiError, type ApiError } from '../api';

export interface LoadState<DataType> {
  data: DataType | undefined;
  error: ApiError | null;
  loading: boolean;
  reload: () => void;
}

interface Result<DataType> {
  key: string;
  data: DataType | undefined;
  error: ApiError | null;
}

export function useLoad<DataType>(loader: () => Promise<DataType>, dependencies: unknown[]): LoadState<DataType> {
  const [reloadCounter, setReloadCounter] = useState(0);
  const [result, setResult] = useState<Result<DataType>>({ key: '', data: undefined, error: null });
  const requestKey = JSON.stringify([...dependencies, reloadCounter]);

  useEffect(() => {
    let isCurrent = true;
    loader()
      .then((data) => {
        if (isCurrent) setResult({ key: requestKey, data, error: null });
      })
      .catch((caught: unknown) => {
        if (isCurrent) setResult((previous) => ({ ...previous, key: requestKey, error: toApiError(caught) }));
      });
    return () => {
      isCurrent = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestKey]);

  const reload = useCallback(() => setReloadCounter((count) => count + 1), []);
  return { data: result.data, error: result.error, loading: result.key !== requestKey, reload };
}
