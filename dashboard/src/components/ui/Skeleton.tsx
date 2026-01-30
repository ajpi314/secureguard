
import React from 'react';

interface SkeletonProps extends React.HTMLAttributes<HTMLDivElement> {
    className?: string;
    width?: string | number;
    height?: string | number;
    borderRadius?: string | number;
}

export const Skeleton = ({ className, width, height, borderRadius, style, ...props }: SkeletonProps) => {
    return (
        <div
            className={`animate-pulse rounded-md bg-slate-200 dark:bg-slate-700 ${className || ''}`}
            style={{ width, height, borderRadius, ...style }}
            {...props}
        />
    );
};
