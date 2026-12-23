# Rebuild only the architecture-independent disk provider from the matching tag.
FROM --platform=$BUILDPLATFORM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src
COPY upstream/ ./
COPY patches/visible-mounts.patch /tmp/
RUN git apply /tmp/visible-mounts.patch && \
    dotnet build src/NzbDrone.Mono/Chaptarr.Mono.csproj -f net10.0 -c Release \
    -p:RuntimeIdentifiers= -o /out

FROM chaptarr/chaptarr:0.9.1000
COPY --from=build /out/Chaptarr.Mono.dll /out/Chaptarr.Mono.pdb /app/
