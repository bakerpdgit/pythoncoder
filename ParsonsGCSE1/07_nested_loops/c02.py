size = int(input("How many rows? "))
# start
for row in range(1, size + 1):
    line = ""
    for column in range(row):
        line = line + "*"
    print(line)
for column in range(size): #distractor
# end
