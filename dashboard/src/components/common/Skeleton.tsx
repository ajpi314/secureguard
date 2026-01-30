import React from 'react';

export const Skeleton = ({
    className,
    width,
    height,
    borderRadius = '0.25rem'
}: {
    className?: string;
    width?: string | number;
    height?: string | number;
    borderRadius?: string;
}) => {
    const style: React.CSSProperties = {
        width: width,
        height: height,
        borderRadius: borderRadius
    };

    return (
        <div
            className={`animate-pulse bg-slate-200 dark:bg-slate-700 ${className || ''}`}
            style={style}
        />
    );
};
