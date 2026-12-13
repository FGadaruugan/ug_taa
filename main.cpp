#include <iostream>
#include <string>
using namespace std;

int main() {
    string a, b = "boroo";
    cin >> a;

    for (int i = 0; i < b.size(); i++) {
        string cnt = "buruu";

        if (b[i] == a[i]) {
            cnt = "zov";
        }
        else {
            for (int j = 0; j < b.size(); j++) {
                if (b[j] == a[i]) {
                    cnt = "zov,bairlal buruu";
                    break;
                }
            }
        }

        cout << a[i] << " " << cnt << endl;
    }
}