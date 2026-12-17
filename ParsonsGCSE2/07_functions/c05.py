# start
def isLeapYear(year):
    if year % 400 == 0:
        return (True)
    elif year % 100 == 0:
        return (False)
    elif year % 4 == 0:
        return (True)
    else:
        return (False)
# end
year = int(input("Year: "))
if isLeapYear(year):
    print(str(year) + " is a leap year")
else:
    print(str(year) + " is not a leap year")
