#include <mach-o/dyld.h>
#include <stdio.h>
#include <stdlib.h>
#include <unistd.h>
#include <limits.h>
#include <libgen.h>
#ifdef __arm64__
#define CPU "arm64"
#else
#define CPU "x86_64"
#endif
int main(void) {
    char exe[PATH_MAX], base[PATH_MAX], java[PATH_MAX], jar[PATH_MAX], icon[PATH_MAX+32];
    uint32_t size = sizeof exe;
    if (_NSGetExecutablePath(exe, &size) || chdir(dirname(exe)) || !realpath("../Resources",base)) return 1;
    if (snprintf(java,sizeof java,"%s/" CPU "/bin/java",base) >= sizeof java ||
        snprintf(jar,sizeof jar,"%s/Vocabulary.jar",base) >= sizeof jar) return 1;
    snprintf(icon,sizeof icon,"-Xdock:icon=%s/App.icns",base);
    execl(java,java,"-Dfile.encoding=UTF-8","-Xdock:name=Vocabulary",icon,"-jar",jar,(char *)0);
    perror("Bundled Java");
    return 1;
}
