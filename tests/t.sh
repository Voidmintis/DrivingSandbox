t () 
{ 
    ( echo "(async()=>{";
    cat lib.js;
    echo "$1";
    echo "})()" ) > /tmp/t_$2.js;
    timeout 280 python3 ${3:-shot.py} /tmp/t_$2.js /tmp/$2.png ${4:-300} $5 $6 2>&1 | grep -E "RESULT|PAGEERR|error|TIMEOUT|rror:" | grep -v "accounts.google\|agent-proxy"
}
